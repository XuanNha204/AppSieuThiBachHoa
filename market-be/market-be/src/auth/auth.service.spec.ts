jest.mock('../users/users.service', () => ({
  UsersService: class UsersService {},
}));

import { ConflictException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService registration constraints', () => {
  const usersService = {
    findByEmail: jest.fn(),
    create: jest.fn(),
    linkSocialProvider: jest.fn(),
  };
  const jwtService = { sign: jest.fn().mockReturnValue('jwt-token') };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(usersService as any, jwtService as any);
  });

  it('rejects local registration when the email already exists', async () => {
    usersService.findByEmail.mockResolvedValue({
      _id: 'existing-user',
      email: 'user@example.com',
    });

    await expect(
      service.signUp({
        name: 'User',
        email: 'user@example.com',
        phone: '0829992812',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('rejects Google registration when the verified email already exists', async () => {
    jest.spyOn(service as any, 'verifySocialIdentity').mockResolvedValue({
      provider: 'google',
      providerId: 'google-user-1',
      email: 'user@example.com',
      name: 'Google User',
    });
    usersService.findByEmail.mockResolvedValue({
      _id: 'existing-user',
      email: 'user@example.com',
    });

    await expect(
      service.socialAuth({
        provider: 'google',
        mode: 'register',
        token: 'verified-google-token-more-than-20-characters',
        phone: '0829992812',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('stores the validated phone when creating a social account', async () => {
    jest.spyOn(service as any, 'verifySocialIdentity').mockResolvedValue({
      provider: 'facebook',
      providerId: 'facebook-user-1',
      email: 'new@example.com',
      name: 'Facebook User',
    });
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockImplementation(async (data) => ({
      _id: 'new-user',
      ...data,
      toObject: () => ({ _id: 'new-user', ...data }),
    }));

    await service.socialAuth({
      provider: 'facebook',
      mode: 'register',
      token: 'verified-facebook-token-more-than-20-characters',
      phone: '0829992812',
    });

    expect(usersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@example.com',
        phone: '0829992812',
        authProviders: ['facebook'],
        facebookId: 'facebook-user-1',
      }),
    );
  });
});
