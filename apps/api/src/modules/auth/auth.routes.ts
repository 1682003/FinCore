import { Router } from "express";
import { prisma } from "../../config/database.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";

const router = Router();

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8).max(72)
});

router.post("/login", async (req, res) => {
    try {
        const data = loginSchema.parse(req.body);

        const user = await prisma.user.findUnique({
            where: { email: data.email.toLowerCase().trim() }
        });

        if (!user || !user.isActive) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const validPassword = await bcrypt.compare(
            data.password,
            user.passwordHash
        );

        if (!validPassword) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            return res.status(500).json({ error: "Server configuration error" });
        }

        const accessToken = jwt.sign(
            { sub: user.id, role: user.role },
            secret,
            { expiresIn: "15m" }
        );

        return res.json({
            message: "Login successful",
            accessToken,
            tokenType: "Bearer",
            expiresIn: 900,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                error: "Invalid login information",
                details: error.issues
            });
        }

        console.error(error);
        return res.status(500).json({ error: "Login failed" });
    }
});

router.get("/me", authenticate, async (_req, res) => {
    try {
        const auth = res.locals.auth as { sub: string };

        const user = await prisma.user.findUnique({
            where: { id: auth.sub },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isActive: true
            }
        });

        if (!user || !user.isActive) {
            return res.status(401).json({ error: "Account unavailable" });
        }

        return res.json({ user });
    } catch {
        return res.status(500).json({ error: "Unable to retrieve profile" });
    }
});

export default router;