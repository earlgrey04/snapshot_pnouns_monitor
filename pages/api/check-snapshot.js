import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  const LAST_ID_KEY = 'snapshot_last_proposal_id_pnouns';

  try {
    console.log('Starting Snapshot check for pnouns DAO...');

    // 1. Snapshot APIから最新の提案を1件取得
    const snapshotResponse = await fetch('https://hub.snapshot.org/graphql', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        query: `query Proposals {
          proposals(
            first: 1,
            skip: 0,
            where: { space_in: ["pnounsdao.eth"] },
            orderBy: "created",
            orderDirection: desc
          ) {
            id
            title
            body
            choices
            start
            end
            snapshot
            state
            author
            created
            link
            space {
              id
              name
            }
          }
        }`
      }),
    });

    if (!snapshotResponse.ok) {
      throw new Error(`Snapshot API error: ${snapshotResponse.status}`);
    }

    const snapshotData = await snapshotResponse.json();
    console.log('Snapshot API response:', JSON.stringify(snapshotData, null, 2));

    if (snapshotData.errors) {
      throw new Error(`Snapshot GraphQL errors: ${JSON.stringify(snapshotData.errors)}`);
    }

    const latestProposal = snapshotData.data?.proposals?.[0];

    if (!latestProposal) {
      console.log('No proposals found for pnounsdao.eth');
      return res.status(200).json({ 
        status: 'success', 
        message: 'No proposals found for pnounsdao.eth',
        timestamp: new Date().toISOString()
      });
    }

    console.log(`Latest proposal ID: ${latestProposal.id}`);

    // 2. Vercel KVから最後にチェックしたIDを取得
    const lastCheckedId = await kv.get(LAST_ID_KEY);
    console.log(`Last checked ID: ${lastCheckedId}`);

    // 3. 最新IDと保存されているIDを比較
    if (latestProposal.id !== lastCheckedId) {
      console.log(`New proposal detected: ${latestProposal.id}`);
      
      // 4. 新しい提案があった場合：MakeのWebhookを叩く
      const makeWebhookUrl = process.env.MAKE_WEBHOOK_URL;
      
      if (!makeWebhookUrl) {
        console.error('MAKE_WEBHOOK_URL environment variable is not set');
        return res.status(500).json({ 
          status: 'error', 
          message: 'MAKE_WEBHOOK_URL environment variable is not set' 
        });
      }

      // 提案の詳細情報を整形
      const proposalData = {
        id: latestProposal.id,
        title: latestProposal.title,
        body: latestProposal.body || '',
        choices: latestProposal.choices || [],
        start: latestProposal.start,
        end: latestProposal.end,
        snapshot: latestProposal.snapshot,
        state: latestProposal.state,
        author: latestProposal.author,
        created: latestProposal.created,
        link: latestProposal.link,
        space: latestProposal.space,
        snapshotUrl: `https://snapshot.org/#/pnounsdao.eth/proposal/${latestProposal.id}`,
        timestamp: new Date().toISOString()
      };

      try {
        const webhookResponse = await fetch(makeWebhookUrl, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(proposalData),
          timeout: 30000 // 30秒タイムアウト
        });

        if (!webhookResponse.ok) {
          throw new Error(`Webhook request failed: ${webhookResponse.status}`);
        }

        console.log('Webhook notification sent successfully');

        // 5. Vercel KVに新しいIDを保存
        await kv.set(LAST_ID_KEY, latestProposal.id);
        console.log(`Updated last checked ID to: ${latestProposal.id}`);

        return res.status(200).json({ 
          status: 'success', 
          message: `New proposal detected and notification sent: ${latestProposal.id}`,
          proposal: {
            id: latestProposal.id,
            title: latestProposal.title,
            author: latestProposal.author,
            created: latestProposal.created
          },
          timestamp: new Date().toISOString()
        });

      } catch (webhookError) {
        console.error('Webhook notification failed:', webhookError);
        return res.status(500).json({ 
          status: 'error', 
          message: `Webhook notification failed: ${webhookError.message}`,
          proposal: {
            id: latestProposal.id,
            title: latestProposal.title
          }
        });
      }

    } else {
      // 6. 新しい提案がなかった場合
      console.log('No new proposals detected');
      return res.status(200).json({ 
        status: 'success', 
        message: 'No new proposals detected',
        lastCheckedId: lastCheckedId,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Error in check-snapshot handler:', error);
    return res.status(500).json({ 
      status: 'error', 
      message: `An error occurred: ${error.message}`,
      timestamp: new Date().toISOString()
    });
  }
}