import { prisma } from "../src/config/database.js";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";

async function main() {
    const passwordHash = await bcrypt.hash("DemoPassword789!", 12);

    const receiver = await prisma.user.upsert({
        where: { email: "demo3.customer@fincore.test" },
        update: {},
        create: {
            name: "Third Demo Customer",
            email: "demo3.customer@fincore.test",
            passwordHash,
            role: "CUSTOMER"
        }
    });

    const sender = await prisma.user.findUniqueOrThrow({
        where: { email: "demo2.customer@fincore.test" }
    });

    for (const user of [sender, receiver]) {
        let wallet = await prisma.wallet.findFirst({
            where: { userId: user.id, currency: "INR" }
        });

        if (!wallet) {
            wallet = await prisma.wallet.create({
                data: {
                    userId: user.id,
                    currency: "INR",
                    balance: new Prisma.Decimal("10000.00")
                }
            });
        } else {
            await prisma.wallet.update({
                where: { id: wallet.id },
                data: { balance: new Prisma.Decimal("10000.00") }
            });
        }

        console.log(`${user.email}: wallet ready`);
        console.log(`Wallet ID: ${wallet.id}`);
    }
}

main()
    .catch(console.error)
    .finally(async () => prisma.$disconnect());
