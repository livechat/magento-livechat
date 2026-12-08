<?php
declare(strict_types=1);

$block = new class {
	public function getLicenseId(): int
	{
		return 1;
	}

	public function getUrl(string $route): string
	{
		$query = $route === 'livechat/getvisitor' ? '?a=1&___store=de' : '';
		return 'https://example.test/' . $route . $query;
	}

	public function isCartSet(): bool
	{
		return true;
	}

	public function isOrderPlacedPage(): string
	{
		return '';
	}
};
$escaper = $escaper ?? new class {
	public function escapeUrl(string $url): string
	{
		return htmlspecialchars($url, ENT_QUOTES);
	}

	public function escapeJs(string $value): string
	{
		return substr(json_encode($value, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP), 1, -1);
	}
};
include __DIR__ . '/../../../../../view/frontend/templates/snippetblock.phtml';
