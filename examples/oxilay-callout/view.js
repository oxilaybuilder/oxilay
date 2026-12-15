Oxilay.hooks.addAction(
	'oxilay.elementReady.agency-callout',
	'oxilay-callout/dismiss',
	( element ) => {
		const notice = element.querySelector( '.agency-callout' );
		notice?.querySelector( '[data-dismiss]' )?.addEventListener(
			'click',
			() => {
				notice.hidden = true;
			},
			{ once: true }
		);
	}
);
