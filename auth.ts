import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { ensureDefaultTags } from "@/lib/default-tags";
import { clearRateLimit, consumeRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/schemas";

const providers = [
  Credentials({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
      rememberMe: { label: "Remember me", type: "text" },
    },
    async authorize(credentials) {
      const parsed = loginSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const { email, password, rememberMe } = parsed.data;
      const limitKey = rateLimitKey("login", email);
      if (!(await consumeRateLimit(limitKey, 10, 15 * 60 * 1000))) return null;

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) return null;

      await clearRateLimit(limitKey);
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        rememberMe,
      };
    },
  }),
  ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
    ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
    : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma as unknown as Parameters<typeof PrismaAdapter>[0]),
  providers,
  secret: process.env.AUTH_SECRET,
  trustHost: process.env.AUTH_TRUST_HOST === "true" || process.env.NODE_ENV === "development",
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  callbacks: {
    authorized({ auth: session, request }) {
      const userId = session?.user?.id;
      if (!userId) return false;
      if (request.nextUrl.pathname.startsWith("/uploads/")) {
        const [, , ownerId, fileName, ...extra] = request.nextUrl.pathname.split("/");
        return ownerId === userId && extra.length === 0 && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:png|jpg|webp)$/i.test(fileName ?? "");
      }
      return true;
    },
    jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
        token.rememberMe = user.rememberMe ?? false;
        token.authenticatedAt = Date.now();
      }
      if (
        token.userId &&
        token.rememberMe === false &&
        typeof token.authenticatedAt === "number" &&
        Date.now() - token.authenticatedAt > 8 * 60 * 60 * 1000
      ) {
        delete token.userId;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) session.user.id = typeof token.userId === "string" ? token.userId : "";
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) await ensureDefaultTags(user.id);
    },
  },
});
