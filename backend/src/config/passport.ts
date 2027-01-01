import passport from "passport";
import { Strategy as GoogleStrategy, type Profile, type VerifyCallback } from "passport-google-oauth20";
import { findOrCreateGoogleUser } from "../services/googleUser.service.js";

export async function verifyGoogleProfile(_accessToken: string, _refreshToken: string, profile: Profile, done: VerifyCallback) {
  try {
    const email = profile.emails?.[0]?.value;
    if (!email) return done(new Error("No email from Google"), undefined);
    // Accounts are matched by address, so an address Google has not confirmed must not open one.
    if (profile._json?.email_verified === false) return done(new Error("Google has not verified this email"), undefined);

    const user = await findOrCreateGoogleUser({
      email,
      googleId: profile.id,
      name: profile.displayName || null,
      avatarUrl: profile.photos?.[0]?.value || null,
    });
    return done(null, user);
  } catch (err) {
    return done(err as Error, undefined);
  }
}

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: process.env.GOOGLE_CALLBACK_URL!,
    },
    verifyGoogleProfile
  )
);

export default passport;
