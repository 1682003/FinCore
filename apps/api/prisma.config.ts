import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

dotenv.config({ path: "../../.env" });

export default defineConfig({
    schema: "prisma/schema.prisma",
    migrations: {
        path: "prisma/migrations",
    },
    datasource: {
        url: process.env.DATABASE_URL ?? "postgresql://fincore_app:placeholder@localhost:5432/fincore",
    },
});
