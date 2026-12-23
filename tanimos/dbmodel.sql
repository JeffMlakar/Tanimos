
-- ------
-- BGA framework: Gregory Isabelli & Emmanuel Colin & BoardGameArena
-- Tanimos implementation : © Jeff Mlakar
--
-- This code has been produced on the BGA studio platform for use on http://boardgamearena.com.
-- See http://en.boardgamearena.com/#!doc/Studio for more information.
-- -----

-- Every shape in play: on the table, in a player's cache, or among the 3 shapes to choose from.
--   piece_location 'offer': piece_arg = slot 1..3
--   piece_location 'cache': piece_arg = player number
--   piece_location 'board': piece_arg = order of placement (1 = first shape played),
--                           piece_ori + piece_p0..p3 = exact position (see modules/php/Geo/Geo.php),
--                           piece_player = number of the player who placed it
CREATE TABLE IF NOT EXISTS `piece` (
  `piece_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `piece_type` CHAR(1) NOT NULL,
  `piece_location` VARCHAR(8) NOT NULL,
  `piece_arg` INT NOT NULL DEFAULT 0,
  `piece_ori` TINYINT NOT NULL DEFAULT 0,
  `piece_p0` INT NOT NULL DEFAULT 0,
  `piece_p1` INT NOT NULL DEFAULT 0,
  `piece_p2` INT NOT NULL DEFAULT 0,
  `piece_p3` INT NOT NULL DEFAULT 0,
  `piece_player` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`piece_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 AUTO_INCREMENT=1;

-- The goal cards. goal_id is the card number (see modules/php/Material/Goals.php).
--   goal_location 'deck':   goal_arg = position in the deck (lowest is drawn first)
--   goal_location 'hand':   goal_arg = player number (face up in front of that player)
--   goal_location 'scored': goal_arg = player number, goal_kind = exact / outline / mirror,
--                           goal_points = points scored, goal_order = order of scoring
CREATE TABLE IF NOT EXISTS `goal` (
  `goal_id` INT UNSIGNED NOT NULL,
  `goal_location` VARCHAR(8) NOT NULL,
  `goal_arg` INT NOT NULL DEFAULT 0,
  `goal_kind` VARCHAR(8) NULL,
  `goal_points` INT NOT NULL DEFAULT 0,
  `goal_order` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`goal_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
