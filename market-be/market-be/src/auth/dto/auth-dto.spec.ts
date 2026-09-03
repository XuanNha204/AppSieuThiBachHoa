import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SignUpDto } from './sign-up.dto';
import { SocialAuthDto } from './social-auth.dto';

describe('Authentication DTO validation', () => {
  const socialToken = 'token-with-more-than-twenty-characters';

  it('normalizes a local registration email and accepts a 10-digit phone', async () => {
    const dto = plainToInstance(SignUpDto, {
      name: 'Nguyen Van A',
      email: '  USER@Example.COM ',
      phone: '0829992812',
      password: 'password123',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.email).toBe('user@example.com');
  });

  it.each(['829992812', '08299928123', '08299abc12'])(
    'rejects invalid local registration phone %s',
    async (phone) => {
      const dto = plainToInstance(SignUpDto, {
        name: 'Nguyen Van A',
        email: 'user@example.com',
        phone,
        password: 'password123',
      });

      expect(
        (await validate(dto)).some((error) => error.property === 'phone'),
      ).toBe(true);
    },
  );

  it('requires a 10-digit phone for social registration', async () => {
    const dto = plainToInstance(SocialAuthDto, {
      provider: 'google',
      mode: 'register',
      token: socialToken,
    });

    expect(
      (await validate(dto)).some((error) => error.property === 'phone'),
    ).toBe(true);
  });

  it('does not require a phone for social login', async () => {
    const dto = plainToInstance(SocialAuthDto, {
      provider: 'facebook',
      mode: 'login',
      token: socialToken,
    });

    expect(await validate(dto)).toHaveLength(0);
  });
});
