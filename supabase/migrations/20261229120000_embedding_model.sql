-- Вектори різних моделей не можна порівнювати між собою, тому пам'ятаємо, чим пораховано кожен.
alter table chunks add column embedding_model text;
alter table chunks add constraint chunks_embedding_has_model
  check ((embedding is null) = (embedding_model is null));
