// A simple web server with a to-do list — no database, just an array in memory

const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const PORT = 3000;

// Start with a couple of tasks so the list isn't empty on first load
const todos = ["Buy groceries", "Study Node.js"];

// Saves us from repeating the same header setup every time we send JSON
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

// Reads a file from disk and sends it back, or returns 404 if it's missing
function serveFile(res, filePath) {
  fs.readFile(filePath, function (err, content) {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 - File Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(content);
  });
}

const server = http.createServer(function (req, res) {
  // Break the URL apart so we can check the path without query strings getting in the way
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  console.log(req.method + " " + pathname);

  // Homepage — just send back the HTML file
  if (req.method === "GET" && pathname === "/") {
    // path.join builds the full path safely — prevents tricks like ../../etc/passwd
    const filePath = path.join(__dirname, "index.html");
    serveFile(res, filePath);
    return;
  }

  // Return the current to-do list as JSON
  if (req.method === "GET" && pathname === "/api/todos") {
    sendJSON(res, 200, { todos: todos });
    return;
  }

  // Add a new task sent from the browser
  if (req.method === "POST" && pathname === "/api/todos") {
    let body = "";

    // The request body comes in as small chunks, so we build it up piece by piece
    req.on("data", function (chunk) {
      body += chunk.toString();

      // If someone sends a gigantic payload, just drop the connection
      if (body.length > 1e6) {
        req.destroy();
      }
    });

    // All chunks received — now we can safely parse the body
    req.on("end", function () {
      try {
        const parsed = JSON.parse(body);
        const task = parsed.task;

        if (!task || task.trim() === "") {
          sendJSON(res, 400, { error: "Task cannot be empty" });
          return;
        }

        todos.push(task.trim());
        sendJSON(res, 201, { message: "Task added!", todos: todos });
      } catch (err) {
        // JSON.parse blows up if the body isn't valid JSON, so we catch that here
        sendJSON(res, 400, { error: "Invalid JSON in request body" });
      }
    });

    return;
  }

  // Nothing matched — tell the client this route doesn't exist
  sendJSON(res, 404, { error: "Route not found" });
});

// If something unexpected crashes the server, at least log what happened
process.on("uncaughtException", function (err) {
  console.error("Uncaught exception:", err.message);
});

server.listen(PORT, function () {
  console.log("Server running at http://localhost:" + PORT);
  console.log("Open your browser and go to http://localhost:" + PORT);
});
