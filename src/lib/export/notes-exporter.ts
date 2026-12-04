import { LessonScript } from '../lesson-schema/schema.ts';

export function buildLessonMarkdown(lesson: LessonScript): string {
  const lines: string[] = [];
  lines.push(`# ${lesson.metadata.title}`);
  lines.push('');
  lines.push(
    `**Subject:** ${lesson.metadata.subject} | **Level:** ${lesson.metadata.level} | **Language:** ${lesson.metadata.language}`
  );
  lines.push('');

  if (lesson.metadata.assumedPrerequisites.length > 0) {
    lines.push('## Assumed Prerequisites');
    for (const p of lesson.metadata.assumedPrerequisites) {
      lines.push(`- ${p}`);
    }
    lines.push('');
  }

  for (const ch of lesson.chapters) {
    lines.push(`## ${ch.title}`);
    lines.push('');
    const chScenes = lesson.scenes.filter((s) => ch.sceneIds.includes(s.id));
    for (const scene of chScenes) {
      lines.push(`### ${scene.title}`);
      lines.push('');
      lines.push('**Board Key Takeaways:**');
      for (const el of scene.elements) {
        lines.push(`- [${el.kind}] ${el.altText}`);
      }
      lines.push('');
      lines.push('**Instructor Explanation:**');
      lines.push(scene.narrationSegments.map((s) => s.text).join(' '));
      lines.push('');
      if (scene.checkpoint) {
        lines.push(`> **Check for Understanding:** ${scene.checkpoint.prompt}`);
        lines.push('');
      }
    }
  }

  if (lesson.metadata.sources.length > 0) {
    lines.push('## Sources & Further Reading');
    for (const src of lesson.metadata.sources) {
      lines.push(`- **${src.title}** (${src.publisher})${src.url ? ` — ${src.url}` : ''}${src.note ? `: ${src.note}` : ''}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function downloadLessonMarkdown(lesson: LessonScript) {
  const md = buildLessonMarkdown(lesson);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${lesson.metadata.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
