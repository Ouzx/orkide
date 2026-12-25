-- The project each post already references becomes its first row in `post_project`.
INSERT INTO `post_project` (`post_id`, `project_id`)
SELECT `id`, `project_id` FROM `post` WHERE `project_id` IS NOT NULL;
