const mongoose = require("mongoose");
const Project = require("../models/Project");

// Loads a project and enforces ownership.
// Returns the project, or null after sending the response (404 or 403).
async function loadOwnedProject(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }

  const project = await Project.findById(id);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return null;
  }

  if (!project.owner.equals(req.user._id)) {
    res.status(403).json({ message: "You do not have access to this project" });
    return null;
  }

  return project;
}

exports.createProject = async (req, res) => {
  const { name, description } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ message: "name is required" });
  }

  const project = await Project.create({
    name,
    description,
    owner: req.user._id,
  });

  res.status(201).json({ project });
};

exports.listProjects = async (req, res) => {
  const projects = await Project.find({ owner: req.user._id }).sort({
    createdAt: -1,
  });
  res.json({ projects });
};

exports.getProject = async (req, res) => {
  const project = await loadOwnedProject(req, res);
  if (!project) return;
  res.json({ project });
};

exports.deleteProject = async (req, res) => {
  const project = await loadOwnedProject(req, res);
  if (!project) return;

  await project.deleteOne();
  res.json({ message: "Project deleted" });
};
