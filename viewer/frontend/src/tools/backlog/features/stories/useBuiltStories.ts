import { useCallback, useEffect, useRef, useState } from 'react';
import { getBuiltStories, messageOf } from '#frontend/src/shared/api/files.ts';
import type { BuiltStoriesReply } from '#shared/types.ts';

const NO_REPLY: BuiltStoriesReply = { stories: [], unreadable: [] };

interface Answer { name: string | null; reply: BuiltStoriesReply; error: string | null }

const NO_ANSWER: Answer = { name: null, reply: NO_REPLY, error: null };

// The stories the finished slices of the open backlog list, read when the backlog changes and whenever `reload` is called, like
// useDesignIndex. `loaded` is false until a read of the open backlog has answered; a later read keeps the earlier answer
// until it answers. A failed read gives no stories and the reason.
export function useBuiltStories(current: string | null) {
  const [answer, setAnswer] = useState<Answer>(NO_ANSWER);
  // The newest request wins, so a slow read of a backlog the user has left cannot overwrite the open one.
  const latest = useRef(0);
  const mounted = useRef(false);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!current) {
      setAnswer(NO_ANSWER);
      return;
    }
    let next: Answer;
    try {
      next = { name: current, reply: await getBuiltStories(current), error: null };
    } catch (err) {
      next = { name: current, reply: NO_REPLY, error: messageOf(err) };
    }
    if (mounted.current && request === latest.current) setAnswer(next);
  }, [current]);

  useEffect(() => {
    void reload(); // a change of backlog starts a newer request, which drops the older one
  }, [reload]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; }; // after unmount no read may set state
  }, []);

  const loaded = current !== null && answer.name === current;
  const { reply, error } = loaded ? answer : NO_ANSWER; // never another backlog's answer
  return { stories: reply.stories, unreadable: reply.unreadable, error, loaded, reload };
}

export type BuiltStories = ReturnType<typeof useBuiltStories>;
