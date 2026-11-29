import { SlashCommandBuilder } from 'discord.js';
import { playQuery, replyMusicSuccess } from '../../services/music/musicActions.js';

export default {
    prefixOnly: true,
    category: 'Music',
    data: new SlashCommandBuilder()
        .setName('mplay')
        .setDescription('Play a song or add it to the queue')
        .addStringOption((opt) =>
            opt.setName('query').setDescription('Song name, URL, or pasted lyrics').setRequired(true),
        ),

    async execute(interaction, config, client) {
        const result = await playQuery(client, interaction, interaction.options.getString('query'));
        await replyMusicSuccess(interaction, result.embed);
    },
};
