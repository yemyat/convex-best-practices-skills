#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const os = require("os");

const SKILL_NAME = "convex-best-practices";
const PACKAGE_DIR = path.join(__dirname, "..");

const SKILL_DIRS = [
  ".cursor/skills",
  ".opencode/skills",
  ".claude/skills",
  ".codex/skills",
  ".github/skills",
  ".factory/skills",
].map((dir) => path.join(os.homedir(), dir, SKILL_NAME));

const FILES_TO_COPY = ["AGENTS.md", "SKILL.md", "README.md"];
const DIRS_TO_COPY = ["rules"];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function install() {
  console.log(`Installing ${SKILL_NAME} skill...`);

  for (const target of SKILL_DIRS) {
    fs.mkdirSync(target, { recursive: true });

    for (const file of FILES_TO_COPY) {
      fs.copyFileSync(path.join(PACKAGE_DIR, file), path.join(target, file));
    }

    for (const dir of DIRS_TO_COPY) {
      copyDir(path.join(PACKAGE_DIR, dir), path.join(target, dir));
    }

    console.log(`  Installed to ${target}`);
  }

  console.log("Done!");
}

function uninstall() {
  console.log(`Uninstalling ${SKILL_NAME} skill...`);

  for (const target of SKILL_DIRS) {
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true });
      console.log(`  Removed ${target}`);
    }
  }

  console.log("Done!");
}

const args = process.argv.slice(2);

if (args.includes("--uninstall") || args.includes("-u")) {
  uninstall();
} else {
  install();
}
