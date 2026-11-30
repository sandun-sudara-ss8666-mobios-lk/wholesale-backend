import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { CreateExternalUserDto } from './dto/create-external-user.dto';
import { UpdateExternalUserDto } from './dto/update-external-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ExternalUser } from './entities/external-user.entity';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigurationService } from 'src/configuration/configuration.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class ExternalUserService {
  constructor(
    @InjectRepository(ExternalUser)
    private externalUserRepo: Repository<ExternalUser>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigurationService,
  ) {}

  async create(name: string, email: string, password: string) {
    const exists = await this.externalUserRepo.findOne({ where: { email } });
    if (exists) throw new BadRequestException('Email already registered');

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = this.externalUserRepo.create({
      name,
      email,
      password: hashedPassword,
    });

    const saved = await this.externalUserRepo.save(user);
    return this.generateTokens(saved);
  }

  async login(email: string, password: string) {
    const user = await this.externalUserRepo.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.is_deleted === "Y") {
      throw new UnauthorizedException('Account is deleted or disabled');
    }

    await this.externalUserRepo.update(user.id, {
      login_hit_count: user.login_hit_count + 1,
    });

    return this.generateTokens(user);
  }

  private async generateTokens(user: ExternalUser): Promise<any> {
    const accessOptions = this.configService.getExternalUserJwtSignOptions();
    const refreshOptions = this.configService.getUserRefreshJwtSignOptions();

    const accessPayload = {
      id: user.id,
      email: user.email,
      role: 'external_user',
      roleType: 'external_user',
    };

    const refreshPayload = {
      ...accessPayload,
      tokenType: 'refresh',
    };

    const accessToken = this.jwtService.sign(accessPayload, accessOptions);
    const refreshToken = this.jwtService.sign(refreshPayload, refreshOptions);

    await this.externalUserRepo.update(user.id, {
      refresh_token: refreshToken,
    });

    const { password, refresh_token, ...userData } = user;

    return {
      ...userData,
      role: 'external_user',
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<any> {
    if (!refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }
  
    const payload = this.jwtService.decode(refreshToken) as any;
  
    if (!payload || payload.tokenType !== 'refresh' || payload.role !== 'external_user') {
      throw new UnauthorizedException('Invalid refresh token');
    }
  
    // Validate token with correct secret
    const secret = this.configService.getUserRefreshJwtSignOptions().secret;
    try {
      this.jwtService.verify(refreshToken, { secret });
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  
    // Find user by ID and check stored token
    const user = await this.externalUserRepo.findOne({ where: { id: payload.id } });
    if (!user || user.refresh_token !== refreshToken) {
      throw new UnauthorizedException('Refresh token mismatch');
    }
  
    // Generate new tokens (login count will NOT increase)
    return this.generateTokens(user);
  }

  findAll() {
    return `This action returns all externalUser`;
  }

  findOne(id: number) {
    return `This action returns a #${id} externalUser`;
  }

  update(id: number, updateExternalUserDto: UpdateExternalUserDto) {
    return `This action updates a #${id} externalUser`;
  }

  remove(id: number) {
    return `This action removes a #${id} externalUser`;
  }
}
