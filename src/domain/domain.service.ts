/* eslint-disable prettier/prettier */
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

@Injectable()
export class DomainService {

    async launchDomain(domain: string, pageSlug: string): Promise<string> {
    // Validate to avoid command injection
    if (!/^[a-zA-Z0-9.-]+$/.test(domain) || !/^[a-zA-Z0-9_-]+$/.test(pageSlug)) {
      throw new InternalServerErrorException('Invalid input');
    }

    const cmd = `sudo /opt/add-domain.sh ${domain} ${pageSlug}`;
    try {
      const { stdout, stderr } = await execAsync(cmd);
      return stdout || stderr;
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }
}
