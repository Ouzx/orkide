CREATE TABLE `post_project` (
	`post_id` text NOT NULL,
	`project_id` text NOT NULL,
	CONSTRAINT `post_project_pk` PRIMARY KEY(`post_id`, `project_id`),
	CONSTRAINT `fk_post_project_post_id_post_id_fk` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_post_project_project_id_project_id_fk` FOREIGN KEY (`project_id`) REFERENCES `project`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
DROP INDEX `post_project_idx`;--> statement-breakpoint
CREATE INDEX `post_project_project_idx` ON `post_project` (`project_id`);