'use client';

/**
 * XPEDITION Phase 7D.5 — Course Lesson Player Route (/courses/[courseId]/learn/[lessonId])
 */

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getCourseLessonById } from '@/lib/courses/courseCatalog';
import { DualModeCoursePlayer } from '@/components/courses/DualModeCoursePlayer';

export default function CourseLessonPlayerPage() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const courseId = typeof params?.courseId === 'string' ? params.courseId : '';
  const lessonId = typeof params?.lessonId === 'string' ? params.lessonId : '';
  const match = getCourseLessonById(courseId, lessonId);

  if (!match) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Lesson not found</h1>
        <p className="text-sm text-slate-600">We could not find that lesson in the selected course.</p>
        <Link href="/courses" className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-sm font-semibold">
          Return to Courses
        </Link>
      </div>
    );
  }

  return <DualModeCoursePlayer course={match.course} module={match.module} lesson={match.lesson} />;
}
