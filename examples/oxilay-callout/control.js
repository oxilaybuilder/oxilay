Oxilay.registerControl( 'agency-tone', ( { value, onChange, attrs, ui } ) => {
	const group = ui.el( 'div', {
		...attrs,
		role: 'group',
		class: 'oxilay-row',
	} );
	for ( const [ tone, name ] of Object.entries( {
		info: 'Info',
		success: 'Success',
		warning: 'Warning',
	} ) ) {
		group.append(
			ui.button(
				name,
				() => {
					for ( const choice of group.children ) {
						choice.setAttribute(
							'aria-pressed',
							String( choice.value === tone )
						);
					}
					onChange( tone );
				},
				{ value: tone, 'aria-pressed': String( value === tone ) }
			)
		);
	}
	return group;
} );
