require("dotenv").config();
const mongoose = require("mongoose");
const Project = require("./src/models/Project");
const Task = require("./src/models/Task");
const Counter = require("./src/models/Counter");
const { prefixFor } = require("./src/utils/issueKey");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  let total = 0;
  for (const project of await Project.find()) {
    if (!project.prefix) { project.prefix = prefixFor(project.name); await project.save(); }
    const tasks = await Task.find({ project: project._id, key: { $exists: false } }).sort({ createdAt: 1 });
    if (tasks.length === 0) continue;
    const counter = await Counter.findByIdAndUpdate(`issue:${project._id}`, { $inc: { seq: tasks.length } }, { new: true, upsert: true });
    const start = counter.seq - tasks.length;
    for (let i = 0; i < tasks.length; i++) { tasks[i].key = `${project.prefix}-${100 + start + i + 1}`; await tasks[i].save(); total++; }
  }
  console.log(`Backfilled ${total} task keys`);
  await mongoose.disconnect();
}
run().catch((err) => { console.error(err); process.exit(1); });
