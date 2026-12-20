export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ads: [] });
  }

  const token = process.env.META_ACCESS_TOKEN;
  const accountId = process.env.META_AD_ACCOUNT_ID;
  if (!token || !accountId) {
    return res.status(200).json({ ads: [] });
  }

  try {
    const cleanId = accountId.replace(/^act_/, '');
    const fields = 'id,name,effective_status,creative{id,title,body,image_url,thumbnail_url,link_url,object_story_spec}';
    const filtering = encodeURIComponent(JSON.stringify(['ACTIVE']));
    const url = `https://graph.facebook.com/v21.0/act_${cleanId}/ads?effective_status=${filtering}&fields=${encodeURIComponent(fields)}&limit=10&access_token=${encodeURIComponent(token)}`;

    const response = await fetch(url);
    if (!response.ok) {
      return res.status(200).json({ ads: [] });
    }

    const data = await response.json();
    const ads = (Array.isArray(data?.data) ? data.data : [])
      .filter((ad) => ad?.effective_status === 'ACTIVE' && ad?.creative)
      .map((ad) => {
        const c = ad.creative;
        const spec = c.object_story_spec?.link_data || c.object_story_spec?.video_data || {};
        const image = c.image_url || c.thumbnail_url || spec.image_url || '';
        const link = c.link_url || spec.link || spec.call_to_action?.value?.link || '';
        return {
          id: ad.id,
          title: c.title || spec.name || ad.name || '',
          body: c.body || spec.message || '',
          image,
          link
        };
      })
      .filter((ad) => ad.image && ad.link);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ ads });
  } catch {
    return res.status(200).json({ ads: [] });
  }
}