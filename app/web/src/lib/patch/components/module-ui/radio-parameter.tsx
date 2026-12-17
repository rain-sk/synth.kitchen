import React, { useCallback, useState } from 'react';

export const RadioParameter: React.FunctionComponent<{
	moduleId: string;
	name: string;
	options: string[];
	value: string;
	commitValueCallback: (newValue: string) => void;
}> = ({ moduleId, name, options, value, commitValueCallback }) => {
	const [id] = useState(() => `${moduleId}_${name}`);

	const onChange = useCallback(
		(e: React.ChangeEvent<HTMLSelectElement>) => {
			commitValueCallback(e.target.value);
		},
		[commitValueCallback],
	);

	const onKeyDown = useCallback((e: React.KeyboardEvent<HTMLSelectElement>) => {
		e.stopPropagation();
	}, []);

	return (
		<section className="radioparam" data-omit>
			<label htmlFor={id}>{name}</label>
			<select
				name={id}
				id={id}
				value={value}
				onChange={onChange}
				onKeyDown={onKeyDown}
			>
				{options.map((option) => (
					<option key={option} value={option}>
						{option}
					</option>
				))}
			</select>
		</section>
	);
};
