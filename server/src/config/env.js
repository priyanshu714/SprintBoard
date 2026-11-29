import "dotenv/config";
export const env = {
  port: process.env.PORT || 4000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpires: process.env.JWT_EXPIRES_IN || "7d",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  isProd: process.env.NODE_ENV === "production",
};
if (!env.mongoUri || !env.jwtSecret)
  throw new Error("MONGO_URI and JWT_SECRET are required");
