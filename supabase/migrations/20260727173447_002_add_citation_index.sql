/*
# Add citation_index to message_sources

Adds an integer column to track the [1], [2] citation order shown to the user.
Nullable so existing rows are unaffected. Used by the chat-stream edge function.
*/

ALTER TABLE message_sources
  ADD COLUMN IF NOT EXISTS citation_index integer;

CREATE INDEX IF NOT EXISTS idx_sources_citation ON message_sources(message_id, citation_index);