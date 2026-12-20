const port = Number(process.env.EDGE_LAB_PORT ?? 4173);
const root = import.meta.dir;

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function safePath(pathname: string): string | null {
  const clean = decodeURIComponent(pathname.split("?")[0]);
  const target = clean === "/" ? "/index.html" : clean;
  if (!target.startsWith("/") || target.includes("..") || target.includes("\\")) return null;
  return `${root}${target}`;
}

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  fetch(request) {
    const url = new URL(request.url);
    const filePath = safePath(url.pathname);
    if (!filePath) return new Response("Bad request", { status: 400 });

    const file = Bun.file(filePath);
    return file.exists().then((exists) => {
      if (!exists) return new Response("Not found", { status: 404 });
      const ext = filePath.slice(filePath.lastIndexOf("."));
      return new Response(file, {
        headers: {
          "Content-Type": types[ext] ?? "application/octet-stream",
          "Cache-Control": "no-store",
        },
      });
    });
  },
});

console.log(`Edge Lab is running at http://127.0.0.1:${server.port}`);
