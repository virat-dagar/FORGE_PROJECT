// Creates the redesign agenda as a project, with descriptions, dependencies,
// and every task assigned to virat@test.com. Uses the real API.
const API = process.env.API_URL || "http://localhost:8000/api";
const EMAIL = "virat@test.com";
const PASSWORD = process.env.PASSWORD || "secret123";

async function call(path, { method = "GET", body, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(`${method} ${path} ${res.status}: ${data.message}`);
  return data;
}

// deps lists titles this task depends on (must exist in the list below)
const AGENDA = [
  {
    title: "App shell with persistent sidebar",
    priority: "HIGH",
    description:
      "Logo and workspace switcher, nav items, starred or recent projects, user at the bottom. Collapses to icons under 1100px.",
    deps: [],
  },
  {
    title: "Top bar with search and ⌘K hint",
    priority: "HIGH",
    description:
      "Search field (visual only for now), notifications bell, help, avatar menu.",
    deps: ["App shell with persistent sidebar"],
  },
  {
    title: "Project header",
    priority: "HIGH",
    description:
      "Breadcrumb, project name and description, status badge, progress bar, view tabs (Overview, Board, List, Activity).",
    deps: ["App shell with persistent sidebar"],
  },
  {
    title: "Board toolbar",
    priority: "MEDIUM",
    description:
      "Filters, sort control, and primary + Issue button on one row.",
    deps: ["Project header"],
  },
  {
    title: "Board columns and cards",
    priority: "HIGH",
    description:
      "Column headers with count and status dot. Cards with issue ID, title, priority chip, label chips, assignee avatar, dependency count on one line.",
    deps: ["Board toolbar"],
  },
  {
    title: "Right-hand detail panel",
    priority: "HIGH",
    description:
      "Opens beside the board. Issue ID, title, status and priority dropdowns, assignee, labels, sprint, due date, linked dependencies with status, description, comments.",
    deps: ["Board columns and cards"],
  },
  {
    title: "Overview page",
    priority: "MEDIUM",
    description:
      "Four stat tiles, projects list with progress, team presence card, live activity feed, My active tasks with tabs, completion donut.",
    deps: [
      "Overall progress endpoint",
      "Team presence on overview",
      "Overview endpoint",
    ],
  },
  {
    title: "Projects list page",
    priority: "MEDIUM",
    description:
      "Card or table view, tabs for All, Active, Completed, Archived, filters for status and member.",
    deps: ["Project progress on list endpoint"],
  },
  {
    title: "Login and register split layout",
    priority: "LOW",
    description:
      "Left panel with headline and four feature points, right panel with form. Solid indigo button, no gradients.",
    deps: [],
  },
  {
    title: "Issue ID per project",
    priority: "HIGH",
    description:
      "Readable key like FOR-201 from a per-project counter. Backend. Reuses the comment counter pattern.",
    deps: [],
  },
  {
    title: "Labels on tasks",
    priority: "MEDIUM",
    description:
      "labels array with a fixed colour palette. Backend. Needed for card chips and label filter.",
    deps: ["Issue ID per project"],
  },
  {
    title: "Sprint field on tasks",
    priority: "LOW",
    description:
      "Simple string for the Sprint line in the detail panel. Backend.",
    deps: [],
  },
  {
    title: "Project progress on list endpoint",
    priority: "MEDIUM",
    description: "Return doneCount and totalCount per project. Backend.",
    deps: ["Issue ID per project"],
  },
  {
    title: "Overview endpoint",
    priority: "HIGH",
    description:
      "GET /api/overview returning project summaries, my assigned tasks, recent activity, completion count. Backend.",
    deps: ["Project progress on list endpoint"],
  },
  {
    title: "Team presence on overview",
    priority: "MEDIUM",
    description:
      "Expose online count per project through the overview response, reusing the presence map. Backend.",
    deps: [],
  },
  {
    title: "Dependency status in detail panel",
    priority: "MEDIUM",
    description:
      "Show each dependency's title and status, read from the task list already loaded.",
    deps: ["Right-hand detail panel"],
  },
  {
    title: "Drag and drop on board",
    priority: "LOW",
    description: "Move cards between columns by dragging. Later.",
    deps: ["Board columns and cards"],
  },
  {
    title: "Command palette",
    priority: "LOW",
    description: "Opens behind the search field. Later.",
    deps: ["Top bar with search and ⌘K hint"],
  },
  {
    title: "Keyboard shortcuts",
    priority: "LOW",
    description: "Shortcuts for board navigation and common actions. Later.",
    deps: ["Command palette"],
  },
  {
    title: "Empty states and loading skeletons",
    priority: "LOW",
    description: "Designed empty, loading, error states across screens. Later.",
    deps: ["Overview page", "Projects list page"],
  },
];

// Titles that are also needed as "Overall progress endpoint" must exist
// so dependencies resolve. Added here so the Overview dependency is real.
AGENDA.splice(
  AGENDA.findIndex((t) => t.title === "Overview page"),
  0,
  {
    title: "Overall progress endpoint",
    priority: "MEDIUM",
    description: "Overall completion percentage across projects. Backend.",
    deps: ["Project progress on list endpoint"],
  },
);

async function run() {
  const { token } = await call("/auth/login", {
    method: "POST",
    body: { email: EMAIL, password: PASSWORD },
  });
  const { user } = await call("/auth/me", { token });

  const { project } = await call("/projects", {
    method: "POST",
    token,
    body: {
      name: "Forge Frontend Redesign",
      description: "Redesign agenda, tracked in Forge itself",
    },
  });
  console.log(`Created project "${project.name}"`);

  // 1. Create every task in agenda order, so position follows the list top to bottom
  const ids = {};
  for (const t of AGENDA) {
    const { task } = await call(`/projects/${project._id}/tasks`, {
      method: "POST",
      token,
      body: {
        title: t.title,
        description: t.description,
        priority: t.priority,
        assignee: user._id,
      },
    });
    ids[t.title] = task._id;
    console.log(`  + ${t.title}`);
  }

  // 2. Set dependencies once every task exists
  for (const t of AGENDA.filter((x) => x.deps.length)) {
    await call(`/tasks/${ids[t.title]}`, {
      method: "PATCH",
      token,
      body: { dependsOn: t.deps.map((title) => ids[title]) },
    });
    console.log(`  → ${t.title} depends on ${t.deps.length} task(s)`);
  }

  console.log(
    `Done. ${AGENDA.length} tasks in "${project.name}", all assigned to ${user.name}.`,
  );
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
