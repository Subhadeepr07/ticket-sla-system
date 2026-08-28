import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface JwtPayload {
  userId: number;
  role: string;
}

export interface GraphQLContext {
  prisma: PrismaClient;
  user: {
    id: number;
    role: string;
  } | null;
}

export const createContext = (initialContext: {
  request: Request;
}): GraphQLContext => {
  const authHeader =
    initialContext.request.headers.get("authorization");

  let user: GraphQLContext["user"] = null;

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      ) as JwtPayload;

      user = {
        id: decoded.userId,
        role: decoded.role,
      };
    } catch {
      user = null;
    }
  }

  return {
    prisma,
    user,
  };
};