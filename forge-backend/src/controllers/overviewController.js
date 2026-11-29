const Membership = require("../models/Membership");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Activity = require("../models/Activity");
const { onlineCount } = require("../socket");

// GET /api/overview
exports.getOverview = async (req, res) => {
  const memberships = await Membership.find({
    user: req.user._id,
    status: "ACCEPTED",
  });
  const projectIds = memberships.map((membership) => membership.project);
  const roleByProject = new Map(
    memberships.map((membership) => [String(membership.project), membership.role]),
  );

  const [projects, memberCounts, progress, assigned, created, activity] = await Promise.all([
    Project.find({ _id: { $in: projectIds } }).sort({ updatedAt: -1 }).lean(),
    Membership.aggregate([
      { $match: { project: { $in: projectIds }, status: "ACCEPTED" } },
      { $group: { _id: "$project", count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: "$project",
          totalCount: { $sum: 1 },
          doneCount: { $sum: { $cond: [{ $eq: ["$status", "DONE"] }, 1, 0] } },
        },
      },
    ]),
    Task.find({ project: { $in: projectIds }, assignee: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean(),
    Task.find({ project: { $in: projectIds }, createdBy: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean(),
    Activity.find({ project: { $in: projectIds } })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const memberMap = new Map(memberCounts.map((member) => [String(member._id), member.count]));
  const progressMap = new Map(progress.map((item) => [String(item._id), item]));
  const projectById = new Map(projects.map((item) => [String(item._id), item]));

  const projectSummaries = projects.map((project) => {
    const projectProgress = progressMap.get(String(project._id)) || { totalCount: 0, doneCount: 0 };
    return {
      _id: project._id,
      name: project.name,
      description: project.description,
      prefix: project.prefix,
      myRole: roleByProject.get(String(project._id)),
      memberCount: memberMap.get(String(project._id)) || 0,
      online: onlineCount(project._id),
      doneCount: projectProgress.doneCount,
      totalCount: projectProgress.totalCount,
      updatedAt: project.updatedAt,
    };
  });

  const totalTasks = progress.reduce((sum, item) => sum + item.totalCount, 0);
  const doneTasks = progress.reduce((sum, item) => sum + item.doneCount, 0);
  const myTasks = assigned.map((task) => ({
    _id: task._id,
    key: task.key,
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    project: task.project,
    projectName: projectById.get(String(task.project))?.name || "Unknown",
  }));

  res.json({
    overallPercent: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
    totals: {
      projects: projects.length,
      tasks: totalTasks,
      done: doneTasks,
      online: projectSummaries.reduce((sum, project) => sum + project.online, 0),
    },
    projects: projectSummaries,
    myTasks,
    createdTasks: created.map((task) => ({
      _id: task._id,
      key: task.key,
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      project: task.project,
      projectName: projectById.get(String(task.project))?.name || "Unknown",
    })),
    activity,
  });
};

// GET /api/progress: overall completion across the user's projects
exports.getProgress = async (req, res) => {
  const memberships = await Membership.find({ user: req.user._id, status: "ACCEPTED" });
  const projectIds = memberships.map((m) => m.project);

  const [counts] = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: null,
        totalCount: { $sum: 1 },
        doneCount: { $sum: { $cond: [{ $eq: ["$status", "DONE"] }, 1, 0] } },
      },
    },
  ]);

  const totalCount = counts?.totalCount || 0;
  const doneCount = counts?.doneCount || 0;

  res.json({
    percent: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
    doneCount,
    totalCount,
  });
};
