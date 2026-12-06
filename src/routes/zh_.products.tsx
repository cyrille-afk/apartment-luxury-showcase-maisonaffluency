import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/zh_/products")({ beforeLoad: () => { throw redirect({ to: "/zh/designers", statusCode: 301 }); } });
