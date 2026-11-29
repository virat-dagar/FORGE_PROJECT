require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const Membership = require("../src/models/Membership");
const Task = require("../src/models/Task");

const PROJECTS = [
  {
    name: "Forge Core",
    description: "Backend, auth, and real-time layer",
    tasks: [
      ["Set up Express server", "DONE", "HIGH"],
      ["Connect MongoDB Atlas", "DONE", "HIGH"],
      ["JWT authentication", "DONE", "URGENT"],
      ["Role-based access checks", "DONE", "URGENT"],
      ["Socket.IO room access", "IN_PROGRESS", "HIGH"],
      ["Rate limit auth routes", "TODO", "MEDIUM"],
      ["Write API error handler", "TODO", "LOW"],
      ["Add request logging", "TODO", "LOW"],
    ],
  },
  {
    name: "Board UI",
    description: "React board, filters, and live updates",
    tasks: [
      ["Kanban columns", "DONE", "HIGH"],
      ["Task detail drawer", "DONE", "HIGH"],
      ["Presence avatars", "DONE", "MEDIUM"],
      ["Filter bar", "DONE", "MEDIUM"],
      ["Drag and drop cards", "TODO", "LOW"],
      ["Keyboard shortcuts", "TODO", "LOW"],
      ["Command palette", "TODO", "MEDIUM"],
      ["Empty states", "IN_PROGRESS", "MEDIUM"],
    ],
  },
  {
    name: "Launch Checklist",
    description: "Everything needed before the demo",
    tasks: [
      ["Deploy backend to Render", "DONE", "URGENT"],
      ["Deploy frontend to Vercel", "DONE", "URGENT"],
      ["Two-window live test", "IN_PROGRESS", "URGENT"],
      ["Prepare viva notes", "TODO", "HIGH"],
      ["Screenshot proof for authorization", "TODO", "HIGH"],
      ["Record demo walkthrough", "TODO", "MEDIUM"],
    ],
  },
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const owner = await User.findOne({ email: "virat@test.com" });
  if (!owner) {
    console.log("Owner account virat@test.com not found. Register it first.");
    process.exit(1);
  }

  for (const p of PROJECTS) {
    const project = await Project.create({
      name: p.name,
      description: p.description,
      owner: owner._id,
    });
    await Membership.create({
      project: project._id,
      user: owner._id,
      role: "OWNER",
      status: "ACCEPTED",
    });

    let position = 0;
    for (const [title, status, priority] of p.tasks) {
      await Task.create({
        title,
        status,
        priority,
        position: position++,
        project: project._id,
        createdBy: owner._id,
      });
    }
    console.log(`Created "${p.name}" with ${p.tasks.length} tasks`);
  }

  await mongoose.disconnect();
  console.log("Seed complete");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
