/**
 * Sequential module progression rules.
 *
 * Modules are ordered by `week` (ascending). A learner may work on a later
 * module only after every earlier module's module quiz has been passed
 * (ModuleProgress.quizPassed = true). The target module itself is exempt from
 * the check so an already-passed module can be retaken.
 */

export interface ModuleOrderItem {
  id: number;
  week: number;
}

export const findBlockingModules = (
  modules: ModuleOrderItem[],
  passedModuleIds: Iterable<number>,
  targetModuleId: number
): ModuleOrderItem[] => {
  const passed = new Set<number>(passedModuleIds);
  const ordered = [...modules].sort((a, b) => a.week - b.week);
  const targetIndex = ordered.findIndex((m) => m.id === targetModuleId);
  if (targetIndex <= 0) return [];
  return ordered.slice(0, targetIndex).filter((m) => !passed.has(m.id));
};
