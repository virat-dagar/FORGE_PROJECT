require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const Membership = require("../src/models/Membership");
const Task = require("../src/models/Task");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const owner = await User.findOne({ email: "virat@test.com" });
  if (!owner) {
    console.log("Owner account not found.");
    process.exit(1);
  }

  const projects = await Project.find({ owner: owner._id });
  let count = 0;

  for (const project of projects) {
    // Only assign to members of this project. The owner is always a member.
    const member = await Membership.findOne({
      project: project._id,
      user: owner._id,
      status: "ACCEPTED",
    });
    if (!member) continue;

    const tasks = await Task.find({ project: project._id, assignee: null });
    // Assign roughly every other unassigned task
    for (let i = 0; i < tasks.length; i += 2) {
      tasks[i].assignee = owner._id;
      await tasks[i].save();
      count++;
    }
  }

  console.log(`Assigned ${count} tasks to ${owner.name}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
