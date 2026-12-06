const baseUrl = process.env.TEST_BASE_URL || "http://localhost:3000";

const transcript = [
  {
    role: "user",
    content:
      "I am a principal buyer representing a family office with cash. Asset class: hotel. Preferred emirate: Dubai. Budget: AED 80M to 120M. Target yield: 30%. Timeline: 2 weeks.",
  },
];

async function main() {
  const response = await fetch(`${baseUrl}/api/brief`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language: "en" }),
  });

  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  console.log(`HTTP ${response.status}`);
  console.log(JSON.stringify(body, null, 2));

  if (!response.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
