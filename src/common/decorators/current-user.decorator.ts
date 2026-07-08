import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export class AuthUser {
  uid: string;
  email: string;
}

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
