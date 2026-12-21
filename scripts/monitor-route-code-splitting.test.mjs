import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/mobile-experience-polish.css", import.meta.url), "utf8");

const deferredWorkspaces = [
  "ContentStudio",
  "MonitorDocumentsPage",
  "MonitorOfflineWorkspace",
  "ReadingLibraryManager",
  "BookEditorialReviewPage",
  "AnnualSchoolAwardsManager",
  "GameContentGovernancePage",
  "AccessControlPage",
  "OperationsCenterPage",
  "EducationDirectoryManager",
  "LearningMaterialReviewQueue",
  "LabsManagementPage",
  "ClassroomStudio",
  "MonitorTodaySession",
  "HomeworkBuilder",
  "HomeworkHelpInbox",
  "AssessmentReviewQueue",
  "StudentAssessmentActivityPage",
  "LearnerEngagementPage",
  "LearnersPage",
  "TeacherWeeklyTimetable",
  "MessagesPage",
  "GuardianVerificationPage",
  "SubscriptionsPage",
  "MiaStudio",
  "TestimonialsInbox",
];

test("large Monitor route workspaces are deferred until selected", () => {
  for (const component of deferredWorkspaces) {
    assert.match(
      app,
      new RegExp(`const ${component} = lazy\\(\\(\\) => import\\(`),
      `${component} should be lazy-loaded rather than included in the first app chunk.`,
    );
  }

  assert.match(app, /<Suspense fallback=\{<div className="workspace-route-loading"/);
  assert.match(styles, /\.workspace-route-loading\{/);
  assert.match(styles, /@media\(max-width:760px\)\{\.workspace-route-loading/);
});

test("authentication, MFA and live notification monitoring stay eager", () => {
  assert.match(app, /import AuthGate from '\.\/components\/AuthGate'/);
  assert.match(app, /import AdminMfaGate from '\.\/components\/AdminMfaGate'/);
  assert.match(app, /import StudyspaceNotificationListener from '\.\/components\/StudyspaceNotificationListener'/);
  assert.match(app, /if \(!mfaVerified\) return <AdminMfaGate/);
});
