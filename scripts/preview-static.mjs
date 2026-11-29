if (!(await Bun.file("out/index.html").exists())) {
  console.error("Run bun run build to generate the static export first.");
  process.exit(1);
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT ?? 3000),
  routes: { "/*": { dir: "./out" } },
});

console.log("FairHire static preview at " + server.url);
