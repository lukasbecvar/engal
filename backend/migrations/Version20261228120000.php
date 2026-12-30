<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Class Version20261228120000
 *
 * The database migration for longer media names (encrypted name is longer than original) and better indexes
 *
 * @package DoctrineMigrations
 */
final class Version20261228120000 extends AbstractMigration
{
    /**
     * Get description text
     *
     * @return string The description text
     */
    public function getDescription(): string
    {
        return 'Longer media names, gallery index and messenger index';
    }

    /**
     * Executes the migration up
     *
     * @param Schema $schema The database schema
     *
     * @return void
     */
    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE media CHANGE name name VARCHAR(1024) NOT NULL');
        $this->addSql('CREATE INDEX media_owner_gallery_idx ON media (owner_id, gallery_name)');
        $this->addSql('DROP INDEX media_owner_id_idx ON media');
        $this->addSql('DROP INDEX media_gallery_name_idx ON media');
        $this->addSql('DROP INDEX IDX_75EA56E016BA31DB ON messenger_messages');
        $this->addSql('DROP INDEX IDX_75EA56E0E3BD61CE ON messenger_messages');
        $this->addSql('DROP INDEX IDX_75EA56E0FB7336F0 ON messenger_messages');
        $this->addSql('CREATE INDEX IDX_75EA56E0FB7336F0E3BD61CE16BA31DBBF396750 ON messenger_messages (queue_name, available_at, delivered_at, id)');
    }

    /**
     * Executes the migration down
     *
     * @param Schema $schema The database schema
     *
     * @return void
     */
    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE media CHANGE name name VARCHAR(255) NOT NULL');
        $this->addSql('CREATE INDEX media_owner_id_idx ON media (owner_id)');
        $this->addSql('CREATE INDEX media_gallery_name_idx ON media (gallery_name)');
        $this->addSql('DROP INDEX media_owner_gallery_idx ON media');
        $this->addSql('DROP INDEX IDX_75EA56E0FB7336F0E3BD61CE16BA31DBBF396750 ON messenger_messages');
        $this->addSql('CREATE INDEX IDX_75EA56E016BA31DB ON messenger_messages (delivered_at)');
        $this->addSql('CREATE INDEX IDX_75EA56E0E3BD61CE ON messenger_messages (available_at)');
        $this->addSql('CREATE INDEX IDX_75EA56E0FB7336F0 ON messenger_messages (queue_name)');
    }
}
