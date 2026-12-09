import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding VibeShort database...');

  // 1. System Config
  await prisma.systemConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      maxVideoSizeMb: Number(process.env.MAX_VIDEO_SIZE_MB || 100),
      allowedMimeTypes: 'video/mp4,video/webm',
    },
    update: {},
  });

  // 2. Admin Account from env
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@vibeshort.app').toLowerCase();
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@VibeShort2026!';
  const adminDisplayName = process.env.ADMIN_DISPLAY_NAME || 'VibeShort Admin';
  const adminHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      username: adminUsername,
      email: adminEmail,
      passwordHash: adminHash,
      displayName: adminDisplayName,
      bio: 'Official VibeShort Platform Administrator',
      role: 'ADMIN',
      status: 'ACTIVE',
      settings: { create: {} },
    },
    update: {},
  });

  // 3. Custom Accounts (Trung Hậu & Bảo Ngọc)
  const trungHauHash = await bcrypt.hash('TrungHau@2026', 12);
  const baoNgocHash = await bcrypt.hash('BaoNgoc@2026', 12);

  await prisma.user.upsert({
    where: { username: 'trunghau' },
    create: {
      username: 'trunghau',
      email: 'trunghau@vibeshort.app',
      passwordHash: trungHauHash,
      displayName: 'Trung Hậu',
      bio: 'VibeShort Creator & Admin ✨',
      role: 'ADMIN',
      status: 'ACTIVE',
      settings: { create: {} },
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { username: 'baongoc' },
    create: {
      username: 'baongoc',
      email: 'baongoc@vibeshort.app',
      passwordHash: baoNgocHash,
      displayName: 'Bảo Ngọc',
      bio: 'Short videos & daily vibes 🌸',
      role: 'USER',
      status: 'ACTIVE',
      settings: { create: {} },
    },
    update: {},
  });

  // 4. Demo Creators
  const demoPasswordHash = await bcrypt.hash('VibeShort@2026', 12);

  const creatorsData = [
    {
      username: 'linh.creative',
      email: 'linh@vibeshort.app',
      displayName: 'Linh Creative',
      bio: 'Filmmaker & Neon Aesthetic Creator in Saigon ✨🎬',
    },
    {
      username: 'minh.tech',
      email: 'minh@vibeshort.app',
      displayName: 'Minh TechLab',
      bio: 'Coding, AI & Setup Tours 💻⚡',
    },
    {
      username: 'hana.vibes',
      email: 'hana@vibeshort.app',
      displayName: 'Hana Vibes',
      bio: 'Lo-fi beats, travel & street food 🍜🎧',
    },
  ];

  const creators = [];
  for (const c of creatorsData) {
    const user = await prisma.user.upsert({
      where: { username: c.username },
      create: {
        ...c,
        passwordHash: demoPasswordHash,
        role: 'USER',
        status: 'ACTIVE',
        settings: { create: {} },
      },
      update: {},
    });
    creators.push(user);
  }

  // 4. Sample Videos (using reliable public MP4 streams for initial demo)
  const existingVideos = await prisma.video.count();
  if (existingVideos === 0) {
    const sampleVideos = [
      {
        authorId: creators[0].id,
        title: 'Midnight Neon Streets in Saigon',
        description: 'Walking through District 1 after rain. #saigon #nightvibes #cinematic',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        musicTitle: 'Midnight Synthwave - Linh Creative',
        category: 'Lifestyle',
        durationSec: 15,
        tags: ['saigon', 'nightvibes', 'cinematic'],
      },
      {
        authorId: creators[1].id,
        title: 'Minimalist Dark Desk Setup 2026',
        description: 'Clean cable management + mechanical keyboard sound test #tech #setup #coding',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        musicTitle: 'Lofi Focus Beats - Minh TechLab',
        category: 'Tech',
        durationSec: 15,
        tags: ['tech', 'setup', 'coding'],
      },
      {
        authorId: creators[2].id,
        title: 'Golden Hour Sunset Over the Bay',
        description: 'Chasing sunsets every weekend. #travel #sunset #chill',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        musicTitle: 'Ocean Breeze - Hana Vibes',
        category: 'Entertainment',
        durationSec: 60,
        tags: ['travel', 'sunset', 'chill'],
      },
      {
        authorId: creators[0].id,
        title: 'Color Grading Short Reels in 30s',
        description: 'Quick LUT workflow for punchy dark tones #filmmaking #editing #cinematic',
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
        musicTitle: 'Studio Pulse - Original Sound',
        category: 'Education',
        durationSec: 15,
        tags: ['filmmaking', 'editing', 'cinematic'],
      },
    ];

    for (const sv of sampleVideos) {
      const video = await prisma.video.create({
        data: {
          authorId: sv.authorId,
          title: sv.title,
          description: sv.description,
          videoUrl: sv.videoUrl,
          musicTitle: sv.musicTitle,
          category: sv.category,
          durationSec: sv.durationSec,
          fileSizeBytes: BigInt(5242880),
          mimeType: 'video/mp4',
          privacy: 'PUBLIC',
          allowComments: true,
          status: 'READY',
        },
      });

      for (const tagName of sv.tags) {
        const tag = await prisma.hashtag.upsert({
          where: { name: tagName },
          create: { name: tagName },
          update: {},
        });
        await prisma.videoHashtag.create({
          data: { videoId: video.id, hashtagId: tag.id },
        });
      }

      // Add sample likes & comments
      await prisma.like.create({
        data: { userId: admin.id, videoId: video.id },
      });
      await prisma.comment.create({
        data: {
          videoId: video.id,
          authorId: creators[1].id === sv.authorId ? creators[0].id : creators[1].id,
          content: 'Love the vibe and framing on this!',
        },
      });
    }

    // Sample follow relationships
    await prisma.follow.createMany({
      data: [
        { followerId: admin.id, followingId: creators[0].id },
        { followerId: creators[1].id, followingId: creators[0].id },
        { followerId: creators[2].id, followingId: creators[1].id },
      ],
      skipDuplicates: true,
    });
  }

  console.log('Seed completed! Admin account:', adminEmail);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
