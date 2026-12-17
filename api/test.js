export default async function handler(req, res) {
    const url = 'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/scoreboard';

    try {
        const response = await fetch(url, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0'
            },
            signal: AbortSignal.timeout(15000)
        });

        const text = await response.text();

        return res.status(200).json({
            version: 'espn-test-1',
            success: response.ok,
            status: response.status,
            url: response.url,
            contentType: response.headers.get('content-type'),
            preview: text.slice(0, 500)
        });

    } catch (error) {
        return res.status(200).json({
            version: 'espn-test-1',
            success: false,
            message: error.message,
            cause: error.cause?.message,
            code: error.cause?.code
        });
    }
}