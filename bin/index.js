#!/usr/bin/env node

const { Command } = require("commander");
const runAudit = require("../lib/auditor");
require("dotenv").config(); // Load .env if it exists

const program = new Command();

program
  .name("figma-audit")
  .description("CLI to compare Figma design styles against a live website")
  .version("1.0.0");

program
  .requiredOption(
    "-u, --url <url>",
    "The local or remote URL to audit",
    process.env.LOCAL_URL
  )
  .requiredOption(
    "-t, --token <token>",
    "Figma Personal Access Token",
    process.env.FIGMA_TOKEN
  )
  .requiredOption(
    "-f, --file <key>",
    "Figma File Key (from URL)",
    process.env.FIGMA_FILE_KEY
  )
  .requiredOption(
    "-n, --node <id>",
    "Figma Node ID to compare against",
    process.env.FIGMA_PAGE_FRAME_ID
  )
  .action((options) => {
    // Run the main logic with parsed options
    runAudit({
      url: options.url,
      figmaToken: options.token,
      fileKey: options.file,
      nodeId: options.node,
    });
  });

program.parse();
