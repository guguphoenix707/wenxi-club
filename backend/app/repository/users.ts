import type { PrismaClient } from '../generated/prisma/client.ts';

export type UserRepository = {
  markLogin(id: string): Promise<void>;
  getStatus(id: string): Promise<string | null>;
};
export function createUserRepository(prisma: PrismaClient): UserRepository {
  return { async markLogin(id: string) {
    const now = new Date();
    await prisma.user.update({ where: { id }, data: { lastLoginAt: now, updatedAt: now } });
  }, async getStatus(id) {
    const user = await prisma.user.findUnique({ where: { id }, select: { status: true } });
    return user?.status ?? null;
  } };
}
