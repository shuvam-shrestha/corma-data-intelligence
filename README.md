# Corma Data Intelligence

**Turning fragmented employee data into consistent, reliable employee profiles.**

Corma Data Intelligence is an interactive product prototype built with Lovable as part of a product design case study. It explores how administrators can manage, standardise and validate inbound employee data from multiple HRIS and Identity Provider systems before it reaches Corma.

## Problem

Employee data from different systems often contains inconsistent field names, values and formats. Conflicting information, missing attributes and unintended overwrites can lead to unreliable employee profiles and downstream workflow issues.

## Proposed Solution

A centralised data management experience that gives administrators greater control over how incoming employee data is interpreted.

### Key Features

1. **Data Quality Dashboard** – Monitor profile completeness, inconsistencies and data issues.
2. **Field Mapping Studio** – Map external source fields to Corma employee attributes.
3. **Value Reconciliation Engine** – Standardise inconsistent values and group equivalent entries.
4. **Source Priority Management** – Define which connected source takes precedence for individual attributes.
5. **Data Validation & Impact Preview** – Review employee-level changes and potential overwrites before applying them.
6. **Monitoring & Alerting** – Detect newly appearing values and manage ongoing data-quality exceptions.

## Demonstration Scenario

The prototype uses a fictional company, Acme Technologies, with 20 employee records and two simulated integrations:

- **Workday:** Human Resources Information System (HRIS).
- **Google Workspace:** Identity Provider (IdP).

The same employee dataset is used throughout the workflow to demonstrate source mapping, value reconciliation, conflict resolution, change approval and ongoing monitoring.

## Technology

- Lovable – AI-assisted application development
- React and TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons

## Scope & Limitations

This is a functional demonstration prototype using simulated Workday and Google Workspace data. It does not connect to live enterprise systems or perform actual employee data synchronisation.

The focus is on inbound data management: source systems → Corma employee profiles.

## Product Objective

Demonstrate how intelligent mapping, value standardisation, source prioritisation and transparent change management can improve employee data quality while reducing administrative effort.

