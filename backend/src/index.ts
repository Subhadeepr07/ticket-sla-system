import dotenv from "dotenv";
import express from "express";
import { createServer } from "node:http";
import { createSchema, createYoga } from "graphql-yoga";
import fs from "node:fs";
import path from "node:path";
import cors from "cors";

import authRouter from "./routes/auth";
import ticketRouter from "./routes/ticket";
import { resolvers } from "./graphql/resolvers";
import { createContext } from "./graphql/context";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174"],
  })
);

app.use(express.json());

app.use(authRouter);
app.use(ticketRouter);

const schemaPath = path.join(
  process.cwd(),
  "src",
  "graphql",
  "schema.graphql"
);

const typeDefs = fs.readFileSync(schemaPath, "utf8");

const schema = createSchema({
  typeDefs,
  resolvers,
});

const yoga = createYoga({
  schema,
  context: ({ request }) => createContext({ request }),
  graphqlEndpoint: "/graphql",
});

app.use("/graphql", yoga);

const server = createServer(app);

const PORT = Number(process.env.PORT) || 5000;

server.listen(PORT, () => {
  console.log(`REST server running at http://localhost:${PORT}`);
  console.log(`GraphQL server running at http://localhost:${PORT}/graphql`);
});