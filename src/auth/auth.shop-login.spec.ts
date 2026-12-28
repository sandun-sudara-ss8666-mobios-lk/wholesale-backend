import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('shop customer login', () => {
  it('looks up the account within the requested vendor', async () => {
    const password = 'correct-password';
    const user = {
      id: 12, email: 'shared@example.test', vendor: { id: 2 },
      password: bcrypt.hashSync(password, 4), status: 'ACTIVE',
    };
    const findUserByEmail = jest.fn().mockResolvedValue(user);
    const service = Object.assign(Object.create(AuthService.prototype), { userService: { findUserByEmail } }) as AuthService;
    expect(await service.validateUser(user.email, password, 2)).toBe(user);
    expect(findUserByEmail).toHaveBeenCalledWith(user.email, 2);
  });
});
