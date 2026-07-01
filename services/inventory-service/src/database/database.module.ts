import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

const databaseUrl = process.env.DATABASE_URL;
const dbHost = process.env.DB_HOST || (process.env.NODE_ENV === "production" ? "postgres" : "localhost");
const dbPort = Number(process.env.DB_PORT || 5432);
const dbUser = process.env.DB_USER || "postgres";
const dbPassword = process.env.DB_PASSWORD || "password";
const dbName = process.env.DB_NAME || "event_driven_system";
const useSsl =
  process.env.DB_SSL === "true" ||
  process.env.NODE_ENV === "production" ||
  Boolean(process.env.DATABASE_URL?.includes("neon.tech"));

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: "postgres",
      ...(databaseUrl
        ? { url: databaseUrl }
        : {
            host: dbHost,
            port: dbPort,
            username: dbUser,
            password: dbPassword,
            database: dbName,
          }),
      // autoLoadEntities can miss entities depending on module import order
      // in Nest. Provide an explicit entities glob so tables are created
      // reliably during app bootstrap.
      entities: [__dirname + "/../**/*.entity{.ts,.js}"],
      autoLoadEntities: true,
      synchronize: true,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    }),
  ],
})
export class DatabaseModule {}
