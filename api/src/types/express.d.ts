// api/src/types/express.d.ts

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        username: string;
        email: string;
        fullName: string;
        role: {
          id: string;
          name: string;
          permissions: string[];
        };
      };
    }
  }
}

export {};