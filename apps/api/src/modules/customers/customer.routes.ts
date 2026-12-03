import { Router } from "express";
import { prisma } from "../../config/database.js";
import { z } from "zod";
import bcrypt from "bcryptjs";

const router = Router();

const registerSchema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email().max(150),
    password: z.string().min(8).max(72)
});

router.post("/register", async (req, res) => {
    try {
        const data = registerSchema.parse(req.body);

        const email = data.email.toLowerCase().trim();

        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            return res.status(409).json({
                error: "An account with this email already exists"
            });
        }

        const passwordHash = await bcrypt.hash(data.password, 12);

        const customer = await prisma.user.create({
            data: {
                name: data.name,
                email,
                passwordHash,
                role: "CUSTOMER",
                wallets: {
                    create: {
                        currency: "INR",
                        balance: 0
                    }
                }
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                wallets: {
                    select: {
                        id: true,
                        currency: true,
                        balance: true,
                        status: true
                    }
                },
                createdAt: true
            }
        });

        return res.status(201).json({
            message: "Customer registered successfully",
            customer
        });

    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                error: "Invalid registration information",
                details: error.issues
            });
        }

        console.error("Customer registration error:", error);

        return res.status(500).json({
            error: "Unable to register customer"
        });
    }
});

export default router;