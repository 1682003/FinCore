import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthPayload {
    sub: string;
    role: string;
}

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const header = req.headers.authorization;

    if (!header?.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Authentication required" });
    }

    try {
        const token = header.substring(7);
        const secret = process.env.JWT_SECRET;

        if (!secret) {
            return res.status(500).json({ error: "Server configuration error" });
        }

        const decoded = jwt.verify(token, secret) as AuthPayload;

        res.locals.auth = decoded;
        next();
    } catch {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
}

export function authorize(...roles: string[]) {
    return (_req: Request, res: Response, next: NextFunction) => {
        const auth = res.locals.auth as AuthPayload | undefined;

        if (!auth || !roles.includes(auth.role)) {
            return res.status(403).json({ error: "Insufficient permissions" });
        }

        next();
    };
}