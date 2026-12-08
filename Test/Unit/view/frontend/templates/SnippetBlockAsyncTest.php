<?php
declare(strict_types=1);

namespace LiveChat\LiveChat\Test\Unit\View\Frontend\Templates;

use DOMDocument;
use PHPUnit\Framework\TestCase;

class SnippetBlockAsyncTest extends TestCase
{
	public function testVisitorRequestDoesNotBlockParser(): void
	{
		ob_start();
		include __DIR__ . '/render-snippet.php';
		$html = ob_get_clean();
		$document = new DOMDocument();
		$document->loadHTML($html);
		$scripts = $document->getElementsByTagName('script');
		$this->assertGreaterThan(0, $scripts->length);
		foreach ($scripts as $script) {
			$nonBlocking = !$script->hasAttribute('src') || $script->hasAttribute('async');
			$this->assertTrue($nonBlocking, 'Visitor request must not block the HTML parser');
		}
	}
}
