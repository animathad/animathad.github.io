---
layout: Post
permalink: /projects
content-type: static
title: Projects
description: Agentic code review, CI/CD, and platform engineering projects I've built or led at Adobe and Rakuten.
---

<p class="about-lead">A few of the projects I've built or led — agentic code review, and the developer platforms and service infrastructure underneath it.</p>

## Agentic code review (Talos) {#agentic-code-review}
<div class="post-meta"><span class="tag">adobe</span> <span class="tag">ai</span> <span class="tag">agents</span> <span class="tag">mcp</span> <span class="tag">code review</span></div>

<div class="talos-article">

<p class="talos-lede">Most AI code reviewers fail for the same reason: they optimize for saying <em>something</em> instead of saying only what is true and worth fixing. Once a bot leaves three noisy comments on a pull request, engineers stop reading the fourth—even when the fourth catches a real production bug.</p>

Talos is Adobe's multi-agent pull-request review system, and it's what I spend most of my time on today. As an engineering manager in Adobe's Builders Experience group, I'm building both the review methodology and the infrastructure to run it reliably at scale. The bet behind it is simple: as engineers shift from writing every line by hand to orchestrating agents as *builders*, code review becomes the primary control plane for quality.

<div class="talos-callout">
  <span class="talos-callout__label">Core design principle</span>
  <p>Treat automated review as a <strong>precision funnel</strong>, not a single-shot prompt. Separate generation (finding candidate risks in parallel) from verification (proving each claim against the actual codebase before a human ever sees it).</p>
</div>

### Why a staged multi-agent pipeline beats one prompt

Asking a single model call to audit security, concurrency, architecture, deployment safety, and documentation in one pass creates competing objectives: the model either misses subtle domain bugs or pads the review with low-value nits. Talos splits the work into five explicit stages—starting with a single cached PR snapshot, fanning out to parallel specialist subagents, validating every observation against a strict schema, and finally running a dedicated adversarial **Challenge** pass whose only mandate is to disprove weak claims.

{% include TalosExplainer.html %}

Three deliberate engineering choices shape how the pipeline behaves in practice:

1. **Specialists with narrow rubrics, not a monolithic reviewer.** Application PRs fan out across *Security*, *Correctness*, *Standards*, *Architecture*, *DevOps*, and *Documentation* (plus *I18n/L10n* only when locale-sensitive code changes). Deployment repositories touching Kubernetes, Helm, or Argo configs route automatically to a dedicated GitOps track focused on rollout safety and environment parity.
2. **Adversarial challenge before formatting.** Rather than trusting a reviewer's self-reported confidence, a separate Challenge agent inspects surrounding callers, middleware, and inherited defaults to try to *refute* each observation. Dropping four plausible-sounding false positives is often more valuable than finding one extra minor issue.
3. **Base-branch instruction hygiene.** Teams can encode local conventions in `.github/copilot-instructions.md` and path-scoped `.instructions.md` files—and Talos intentionally reads them from the *base revision*, never from the untrusted PR branch under review.

### One methodology, two surfaces, predictable scale

Developers shouldn't have to wait for CI to get feedback, and platform teams shouldn't have to maintain two divergent review systems. Talos runs the exact same specialist prompts and Model Context Protocol (MCP) tool contracts in two modes: **Cloud PR review** (triggered via webhook or `/talos`) and a **Local Pre-Flight plugin** for GitHub Copilot CLI and Claude Code that inspects local diffs before `git push`.

{% include TalosArch.html %}

Running long-lived agent workflows across thousands of repositories is as much a distributed-systems problem as an AI problem. Underneath the prompts, Talos pairs custom MCP servers (for cached SCM context and deterministic diff/schema validation) with a split-queue execution plane: Redis coordinates deduplication, quota reservations, and head-commit supersession; standard and heavy queues isolate fast diffs from warm-cached monorepos; a dead-letter worker reconciles terminal failures cleanly; and continuous evals and telemetry track precision and latency across model upgrades.

</div>

## CI/CD platform {#ci-cd-platform}
<div class="post-meta"><span class="tag">adobe</span> <span class="tag">ci/cd</span> <span class="tag">platform</span></div>

I manage Adobe's default CI/CD systems and services — the build and release pipelines Adobe's engineers ship on every day.

I presented part of this work at ArgoCon 2022: [*From PR to Artifactory in 60 Secs!*](https://www.youtube.com/watch?v=JD3dRElwXMM), on the release pipeline for the Adobe Service Runtime Java libraries.

## Adobe Service Runtime {#adobe-service-runtime}
<div class="post-meta"><span class="tag">adobe</span> <span class="tag">java</span></div>

Adobe Service Runtime (ASR) is an implementation of the [Microservice chassis](https://microservices.io/patterns/microservice-chassis.html) pattern. It provides mechanisms to handle cross-cutting concerns like logging, health checks, metrics, and easy access to foundational Adobe services via connectors.

ASR primarily supports Java and Spring, with a few libraries available for Python.

### Why is ASR required?

1. Provide a collection of components, tools, and best practices ([12 factor](https://12factor.net/)) which enable rapid development of four-9s-capable, innovative, and secure services at Adobe by product and research teams.
2. Enable a container-first deployment system.

### My role in this project

- I'm the hands-on lead engineer/architect/product manager for this suite of libraries.

### Impact of ASR at Adobe

- Using ASR has saved 4–6 weeks of setup time for new Java projects at Adobe.
- Secure BOM for every Adobe service that uses ASR.

## Service Registry Wrapper APIs {#service-registry-wrapper-apis}

At Adobe we use ServiceNow as the service catalog store. This store has all the metadata for a given service — GitHub repo, owner info, cost centers, endpoints, API docs, and more.

Every microservice onboarded onto Adobe's Developer Platform has an entry in ServiceNow. During onboarding of a new service to Adobe's IDP, the platform can create a Service ID if it doesn't have one. For services that already have an ID, we need to validate whether the user is using the right Service ID.

To cater to these needs, we created a wrapper around ServiceNow — a Golang-based gin-gonic service.

## Other projects

A few more I've worked on, briefly:

- **VeraLIS: Laboratory Information Systems** <span class="post-meta" style="display:inline"><span class="tag">java</span> <span class="tag">vaadin</span> <span class="tag">veracyte</span></span>
- **SPRODA: Slice Product Data for Advertising** <span class="post-meta" style="display:inline"><span class="tag">aws</span> <span class="tag">dynamodb</span> <span class="tag">faas</span> <span class="tag">lambda</span> <span class="tag">rakuten</span></span>
- **Grandcentral**
- **Provisioner**
- **Glider**

More on my [About](/about) page, or on [GitHub](https://github.com/animathad).
