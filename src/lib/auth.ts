import NextAuth, { AuthError } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Resend from "next-auth/providers/resend";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

// Auth.js only passes AuthErrors back to the sign-in page's action; any other
// error redirects to a generic "Configuration" error page.
class EmailSigninError extends AuthError {
  static type = "EmailSignin";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db as any),
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email as string;

        if (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) {
          const { signInRatelimit } = await import("@/lib/redis");
          const { success } = await signInRatelimit.limit(email.toLowerCase());
          if (!success) return null;
        }

        const user = await (db as any).user.findUnique({
          where: { email },
        });
        if (!user?.password) return null;
        const valid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );
        if (!valid) return null;
        return user;
      },
    }),
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM ?? "noreply@example.com",
      async sendVerificationRequest({ identifier: to, url }) {
        const callbackUrl = new URL(url).searchParams.get("callbackUrl") ?? "";
        // Auth.js makes callbackUrl absolute, so compare only its path.
        const { pathname } = new URL(callbackUrl, url);
        const locale = pathname.startsWith("/es/") || pathname === "/es" ? "es" : "en";
        try {
          const { sendSignInEmail } = await import("@/lib/email");
          await sendSignInEmail({ to, url, locale });
        } catch (err) {
          console.error("[auth] sign-in email failed", err);
          throw new EmailSigninError("Could not send the sign-in email");
        }
      },
    }),
  ],
  // JWT strategy keeps sessions in a cookie — required for Edge middleware
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/en/auth/signin",
    error: "/en/auth/error",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        (session.user as typeof session.user & { id: string }).id =
          token.id as string;
      }
      return session;
    },
  },
});
