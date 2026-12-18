-- O bucket continua privado e mantém as políticas de acesso existentes.
update storage.buckets
set file_size_limit = 5242880
where id = 'user-avatars';
